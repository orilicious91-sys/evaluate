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

## Spaces

A space is an empty universe in three dimensions. Nothing is built in: you put in it what you want, decide how things act on each other, and compare what you built with a 3D file. No AI is used, only geometry and calculation. Each space belongs to a category, and is kept and synced like the rest.

**Things.** Add a ball, a box, a tube, a cone, a ring, clay, a liquid or a label. Tap a thing to choose it, then pull it: up and down lifts it, any other way slides it. Its place, size, turn and colour can also be written. A ring has the width of its band too: the size changes the whole ring, and the band changes its hole. A tube has the width of its wall: make it thin and close it at the bottom, and you have a glass. "Thinner or thicker" changes the width and the depth and keeps the height. Arrows, lines and circles have their own thickness. Colours can be one, a rainbow, or go from one to another: around the thing, from the bottom to the top, or from the middle outward. "See-through" lets you look inside.

**Floor.** It has no end. In the section Floor you can hide it, or make it solid, so that things and liquids stop on it.

**Liquid.** A liquid floats and holds itself together. While you control it: Pull carries it with your hand, Push sends it away, Swirl makes it turn, Gather brings all of it to your hand as a ball. On a phone, two fingers are two hands. With a mouse, the wheel moves your hand closer or farther while you hold the liquid. Done keeps it exactly as it is at that moment. With some weight it falls; it flows around things that are solid. Two liquids that meet mix their colours, as paints do. It follows your laws too, when time passes: a law acts on the whole liquid, as if it were all in its middle. A liquid does not push solid things. A slow device uses fewer, bigger drops.

**Recenter.** It brings everything back to the middle of the picture, at a size where all of it can be seen. Nothing is moved in the space itself. While clay is being sculpted, the axes and the arrows are hidden; Done, or any other change to the space, brings them back.

**Clay.** Press Sculpt, then draw on the clay: Pull, Push, Smooth, Drag, Flatten, Paint. "Same all around" works like a potter's wheel. "Mirror" does the same on the other side.

**Files.** "Open a 3D or HTML file" reads .glb, .gltf, .obj, .stl and .ply. Choose a file together with the pictures, .bin or .mtl files it needs. Its parts keep their names. A heavy file is made lighter, to about 36,000 triangles. An HTML page opens in a closed box that cannot see the app or your key; "Take its 3D objects" brings its shapes into the space if it was made with three.js. Files packed with Draco cannot be read.

**Axes, arrows, numbers.** Draw lines, circles and arrows above the space. A number has a slider.

**Rules.** One rule on each line:

- `moon.pos = earth.pos + rotate((3, 0, 0), t)`: a thing follows others, or the time t
- `ball.colour = if(touch(ball, box), red, green)`: changes with what happens
- `each one: one.acc = (0, 0, -9.8)`: a law for every thing
- `each one, other: one.acc = other.mass (other.pos - one.pos) / dist(one, other)^3`: a law between every two things; the pushes add up
- `when touch(ball, ground): ball.colour = red; score = score + 1`: happens once, each time it becomes true
- `w = u + v`, `S = span(u, v)`, `f(v) = (v.x + v.y, v.y, v.z)`: arrows, spans and functions
- `u + v = v + u`: says something. "Is it always true?" tries 400 random cases. This is evidence, not a proof

A thing has `pos`, `size`, `width`, `depth`, `height`, `turn`, `colour`, `seen`, `vel` and `acc`. Give it others, like `apple.mass = 3`. `bounce` is the speed it keeps when it meets something solid. "Solid" and "Nothing can move it" are ticks on each thing. Things do not spin when they hit each other, and `touch` and "solid" treat a hollow shape as if it were filled.

**Compare.** Tick what is yours and what the model is: whole things, or parts of them. Choose what to line up first: the place, the size, the best turn. Then write your criteria:

- `far(mine, model) < 5%`, `farthest(mine, model) < 15%`: the distance between the surfaces, as a part of the size of the model
- `overlap(mine, model) > 80%`: the volume they share
- `mine.height / mine.width = model.height / model.width within 10%`: any measure, with how close is close enough
- `width(mine, 0.7)`: how wide it is at 70% of its height
- `colourgap(mine, model) < 10`: 0 is the same colour, 100 is black against white
- also `volume`, `area`, `roundness` and the names of the parts, like `model.stem.height`

"See where it differs" colours what you made: red sticks out of the model, blue is inside it.

## Adding a word

The form has the **group** (a category or a subcategory), the **word**, and the **sources of its definition**, in order of priority. The first source counts most when an answer is marked, and the arrows move them:

- **What your websites say**: the websites of the group. Tick the ones to use for this word. "Choose the definition" looks the word up on one of them: on Wikipedia you then tap the sentences to use, and in a dictionary you take one of its definitions. The websites that no app can read open in your browser with the word already searched; copy the definition there and paste it in the form. "Change the websites of…" opens the list of the group.
- **Your own words**: write your own definition. It can stay empty.
- **Add a web page**: paste any address. Wikipedia opens inside the app, and so does any website that allows it. For the others, open the page in your browser, copy the definition and paste it.
- **Add a document**: explore one of your documents or a new file. "Definitions of the word" shows the sentences that define it, "Search" looks for any words, and "Page by page" shows the text of each page, where you tap the sentences to use. "See the real page" shows the page itself.

What you choose on a page or in a document goes first, before what the websites say and before your own words, unless you move it. The passage you chose is the definition: the rest of its page is not used.

The glossary shows the word, its group, its definition and where it comes from, and nothing else. Other names, words not to mix up, facts and examples written before are no longer shown in the form. They stay in your file, and the marking still uses the first three.

A word can have a definition in several groups. Add it again in the other group: it stays one entry, and only the definition that fits the question's category is used for marking.

## Definitions in documents

"Read a document" opens a PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), text, Markdown, CSV or web page file. It is read on the device and never sent. Only the definitions you tick are added, with the sentence they come from and the page number. Scanned pages cannot be read.

## Checking a document

Each definition found in a document has a button that opens its page, with the sentence marked on it. The arrows go to the other pages, and a wrong page can be corrected there. A PDF is drawn as it is. Word, web and text files have no fixed pages, so their text is shown instead, and a PowerPoint file is shown slide by slide. When the number printed on a page is not its place in the file, both are given.

"Search in this document" has two ranges, and the choice is remembered. "The word being defined" shows only the definitions of that word, and the sentences that may define it. "The whole document" looks everywhere. Both say on which pages a word is, open them, and can make a definition from a sentence.

The list of definitions is never lost by leaving it: "Back to the definitions" is always in sight on a page, and the menu, the browser's back button and even a reload bring the list back with its ticks and corrections. It goes away when you close it without saving, or when you open another document.

"Save the document" keeps a document without adding any word from it. "Documents", in the glossary, lists what is saved, saves several files at once, and opens their definitions or their pages at any time. When you add words, the document is saved too unless you untick the box. Documents stay on that device and are never synced. On another device, choose the same file once.

## Questions from a document

"Make questions from a document", under Questions, reads a course and finds its definitions by rules. Each one you tick becomes a word of the glossary and a question, "What is …?" or "Qu'est-ce que … ?", in the language of the document. The sentence of your course is the first source its answers are marked with. Questions like "why" or "what happens if" have to be written by hand.

## No AI agent

Nothing in the app is an AI agent, and nothing calls one. Reading documents, finding definitions, choosing sources and marking all follow rules and dictionaries. Two things use a small AI model on your device, and only when you ask: the embeddings (the Embeddings screen), and the browser's own translator (the "Translate" buttons).

## French documents

When a document is in French, the app says so. You can keep its definitions in French, because answers in both languages are marked, or tap "Translate the definitions". The French word is kept beside the English one. "Read the whole document in English" translates the text paragraph by paragraph, can show the French under it, and can save the result as a web page file.

The translator is the one built into the browser (`translate.js` only calls it). It is a small AI model that runs on the device, so the text is sent nowhere, and it has no part in the marking. Chrome from version 138 and Edge from version 148 have it on a computer, and Chrome from version 161 on most Android phones. The first use downloads a language pack. Without it, the app links to Google Translate, which translates whole files but receives them.

### The right technical words

A plain translator writes "body" for "corps" and "internal composition law" for "loi de composition interne". So the app has a translation dictionary, in the glossary under "Translations". In order of priority it holds:

1. your own words: the French and English names of the words of the glossary, and the pairs you correct or add,
2. the dictionaries you upload: two columns, French and English, in Excel, CSV, Word, PDF or plain text,
3. the list of the app, `terms-fr-en.txt`: about 1,000 words of maths, physics, computer science and chemistry. It is plain text, so you can read it and add to it,
4. Wikipedia and Wiktionary, for a defined word that is in none of them, and only when they are in one of your lists of websites. Only that word is sent, and what is found is kept.

The same word changes with the subject: "corps" is a field in maths and a body in physics. The app guesses the subject from the words of the document, and you can change it above the definitions.

The name of a defined word is taken straight from the dictionary. For the sentences, the app checks that the right words are there. Where the translator wrote another one, it puts the right one in its place, or translates the sentence again with the right word in it. If a word is still missing, it is written under the sentence.

When you save a word, its other language is found by itself, and the app says which word it took. An answer in either language counts. If it is not the right word, correct the pair in "Translations": the word of the glossary changes with it.

## How answers are marked, without AI

The app always gives a mark first: got it, nearly, or missing. Then it shows its reasons, and "Check it yourself" lets you compare and correct it. Your word is the last one, and it is remembered.

For a question like "What is a server?", with one key point:

1. It gathers several definitions of the word and puts them in order of priority: first the sources you chose for the word (web addresses, sentences of your documents, parts of pages you kept), then what the websites of your list say, and last your own key point. You can change the order of the definitions of a word, and the order of the websites of a category. What the app finds by itself always comes after the sources you chose. Only the word itself is sent to websites.
2. The first source decides what is spoken of. A source that speaks of something else (a server in a restaurant) is set aside, and the result says so. The same happens to a key point that does not match.
3. It lays the others side by side. What several of them say is essential. What only one says counts a little.
4. It compares your answer with that, through dictionaries and a web of facts (`facts.txt`): "processes requests" is another way to say "provides services", a program is close to a machine. The definition of a word links it to others too.
5. It checks who does what. "The client provides services to the server" uses all the right words and is still not right.

When your key point says less than the sources, the result tells you what they add.

For other questions, each key point is cut into ideas, and the mark follows how many of them are in your answer.

When it is not sure, it says so. These are rules, not understanding. Measured on 159 answers used to tune it, with the sources first: 64 answers in 100 get exactly the right mark, 28 are half a mark off and 8 are plainly wrong. On 77 other answers: 56, 36 and 8. A good key point used to give slightly better marks when it came first, but a poor or wrong one spoiled them. With the sources first, a wrong key point changes little. It is at its best in computing, where the web of facts is richest.

You can teach it: "Same as" and "Facts about it" in the glossary, other correct definitions in a question, and kept parts of pages all count from the next answer.

Embeddings, which are a small AI model, mark only if you choose one on the Embeddings page.

## Websites for definitions

The app comes with no website. Until you add one, no website is asked for a definition: an answer is marked with your key point, your own definition, and the pages and documents you chose for the word.

Settings, "Websites by category", holds the list of each category. Add a website by its address, delete it, or move it with the arrows: the first one counts most. Each change is saved at once and can be undone. "Delete all" empties one category, and "Delete all the websites" empties every list. A category inside another one has the same list, unless you give it its own, which can also be empty. The same list opens from a word, and under Questions. In the glossary, each word can leave some of them out.

Once added, some websites are read by the app: Wikipedia in any language, the English and French Wiktionary, and Merriam-Webster with a free key. Adding the address of WordNet, wordnet.princeton.edu, uses the dictionary that comes with the app, so nothing is sent. Every other website opens in your browser with the word already searched; copy the definition there and paste it.

A website of your lists is contacted when you search, and after you answer a "What is" question. Only the word is sent, with the name of the category to Wikipedia, never your answer. A definition you accept keeps a link to its page. Sentences from Wikipedia and Wiktionary are under CC BY-SA 4.0.

The dictionaries in the folder are not websites. They tell the marking which words mean the same, and they work without the internet.

## The address of each word

"An address for each word", in the glossary, fills in the web addresses of all your words on one page. For a Wikipedia page added there, the first sentence is the definition, and the whole page helps the marking. To choose another part, edit the word.

## When an answer is not clear

Like in an oral exam, the app can ask you to be more precise before it marks: when a word of your answer is linked to nothing it knows ("What do you mean by it?"), or when a kind of idea is missing ("What does it do?"). It never says the missing idea. It asks twice at most, your reply is marked together with your answer, and "Mark it as it is" skips the question. A clear mistake is marked at once. An exam does not ask: its answers are marked together at the end.

There is no AI in this. The rules are in `doubt` and `joined`, in `reason.js`. A box under the answer turns it off.

## Reading pages and keeping parts of them

"Read" beside a glossary word, or "Read pages, and keep parts" after a mark, opens the pages of a word. The list "Read here" is empty until you add something: with "Find pages", which searches your websites and adds only what you tick, or with an address. "Select all" ticks the whole list, and "Delete" removes what is ticked, with the source that the page gave to the word. A page counts in the marking only once you have ticked parts of it: nothing is ticked in advance.

Wikipedia pages open inside the app, cut in their parts: tick the ones you want to keep, or all of them. Other websites of your list do not let apps read them, so there is a link to each one. The link opens the website's own page or search. GeeksforGeeks, MathWorld, Bibm@th, HyperPhysics and the websites you add are searched with Google, inside that website only. You can copy text there and paste it, with its address, to keep it too.

Each kept page is a small file in the `evaluate-pages` folder of your private repository. The shapes of your clay and of your 3D files are there too. When you change or delete one of them, its older file stays in that folder and is no longer used.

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
| `reason.js`, `facts.txt` | Compares definitions and gives the mark. `facts.txt` is plain text: you can read it and add to it |
| `glossary.js` | Your dictionary: finds synonyms, words that must not be mixed up, and writes extra phrases from them |
| `translate.js`, `terms-fr-en.txt` | French to English, with the browser's own translator and the dictionary of technical words |
| `doc.js`, `pdf.js`, `pdf.worker.js` | Read documents and find definitions in them |
| `space.js`, `shapes.js`, `rules.js`, `axes.js` | Spaces: the 3D view, the solids and what is measured on them, the rules, the colour names of axes |
| `three.js` | Draws in three dimensions and reads 3D files |
| `look.js` | Definitions on other websites: searches Wikipedia, and builds the links to the other websites |
| `words.js`, `dict-*.txt`, `gloss-en.txt` | The dictionaries, and what words have to do with each other |
| `ideas.js` | Cuts key points into ideas and looks for them in an answer |
| `grade.js` | Compares those numbers with each key point (cosine similarity) |
| `lab.js` | The embedding workshop: builds the vectors, reads the formulas, runs the test |
| `lab.json`, `lab.bin` | 87 marked answers, used to score an embedding |
| `qrcode.js` | Draws the QR code |
| `vocab.json`, `words.bin`, `layers.bin` | The language model, about 38 MB, fetched once per device |
| `starter.json` | The kinematics questions |
| `sw.js`, `manifest.webmanifest` | Installing and working offline |

To learn how it works, start with `facts.txt` and `reason.js`, the heart of the marking. For embeddings, read `grade.js`. Then read `FORMULAS` and `parts` near the top of `lab.js`: that is where cosine and the others are computed.

## The icon on a phone

Android keeps the icon an app was installed with. When the icon changes, Chrome proposes the new one in the menu of the installed app, as "Review app update". Files whose name starts with `logo2` are the older icon and can stay.
