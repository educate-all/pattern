# Pattern

Serve the repository root over HTTP to preview the site locally. For example, run `python -m http.server 8000` from the root and open [localhost:8000](http://localhost:8000).

Each track’s `catalog.js` contains its pattern and problem entries. Add an entry there using a unique ID. The track’s `index.html`, `page.js`, and styles handle the interface.

For DSA and LLD, add implementations under the track’s `examples/solutions/` directory. Name each file after the problem ID and use its language extension, such as `min-window-substring.py`. DSA problems use C++, Python, and Java. DSA pattern templates use C++ and Java and live in `dsa/examples/templates/`, named after the pattern ID. In LLD, list the languages you provide in the problem’s `languages` field using `java`, `cpp`, `python`, or `typescript`. The first entry is the fallback when the reader’s preferred language is unavailable.

Format the source files directly. The site highlights their syntax and copies the same text shown in the code block.
